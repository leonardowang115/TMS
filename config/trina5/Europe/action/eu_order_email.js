/**
* 欧洲订单发放同时，推送邮件信息；
* 订单信息row;一个订单对应一封邮件，系统不会合并到一个邮件里
* @auth hss
*/
/**
* row                     订单数据
* ownerEmail              owner邮箱
* workMap                 欧洲邮箱工作组
* isCancel                是否取消邮件
* appointEmailList        指定收件人
* appointEmailFiles       指定邮件附件
* isCommit                是否提交操作
* isOutboundRma           是否RMA出库邮件
* commitComments          提交的备注信息
*/
common.eu_order_send_email = function ($, row, ownerEmail, workMap, isCancel, appointEmailList, appointEmailFiles, isCommit, isOutboundRma, commitComments) {
  var returnMap = common.hashMap();
  var emailList = common.arrayList();
  var emailCopyList = common.arrayList();
 	var otmHost = common.get_preference($, "Phase5Host", "http://172.22.2.118:8080");
  logger.info("======otmHost=====" + otmHost);
  var user_name = $.userName;
  var userData = $.queryService.select("user").eq("user_gid", user_name).findAll();
   var emailFlag ="";
   var returnFlag = 'S';
   var errorMessag = "";
    try{
        /*出仓、销售并分销
         *港口直发、销售并分销
         *港口直发、销售并直销;
         *注意：三种发送条件，邮件主题、正文内容、邮件附件保持一致，只是收件人不一样;
         */
      var title=row.channel+"-EU"
      if (row.lane_type == 'direct') {
        title = title + ' Direct to site delivery'
      }else if (row.lane_type == 'Outbound') {
        if (row.release_count == 0) {
          title = title + ' warehouse goods release'
        }else {
          title = title + ' warehouse goods partial release'
        }
      }
      title = title +":"+row.customer_name+"--"+ row.customer_pi_real+"--"+ row.inco_term+"--"+(row.release_count == 0 ? 'OK' : row.release_count);
      if (isCancel == 'Y') {
        title = '[CANCEL]' + title;
      }else if (isCancel == 'N') {
        title = '[UPDATE]' + title;
      }else {
        title = '[NEW]' + title;
      }
      if (otmHost.indexOf('otms.trinasolar')<0) {
        title = "【测试】" + title;
      }
      var acSet = row.customer_pi_real.toString().split('-')[0]

      //具体内容
      var content="<html><META http-equiv='Content-Type' content='text/html; charset=utf-8'><body>"
        content += "<h4>Operator : "+ (userData.length > 0 ? userData[0].common_name : (lin.is_delete == '2' ? "color:red;" : "")) +"</h4>"
        content += "<h4>Operator email : "+ (userData.length > 0 ? userData[0].email : (lin.is_delete == '2' ? "color:red;" : "")) +"</h4>"
         content += "<h4>Hi,</h4>"
         if (isCancel == 'Y') {
           content += "<h4 style='color: red'>WE WILL CANCEL THE BELOW GOODS</h4>"
           content += "<h4 style='color: red'>HISTORAL MESSAGE:</h4>"
         }
         content += "<h4>It’s the "+(row.release_count == 0 ? 'OK' : row.release_count)+" to release goods to --"+row.customer_name+"----PI:"+row.customer_pi_real+"----with "+row.inco_term+"----"+ (row.release_count == 0 ? 'OK' : row.release_count) +"</h4>";
         content += "<h4>The Commercial Invoice and Packing List are attached. Please check the information, thanks.：</h4>";

         // logger.info("======commitComments=====" + commitComments);
         // logger.info("======!common.isNullOrEmpty(commitComments)=====" + !common.isNullOrEmpty(commitComments));
         // if (!common.isNullOrEmpty(commitComments)) {
         //   content += "<h4 style='color: red'>"+ commitComments +"</h4>"
         // }
         if (!common.isNullOrEmpty(commitComments)) {
           content += "<h4 style='color: red'>"+ commitComments +"</h4>"
         }
         //表单数据，获取订单明细行数据：
         var orderLineList = $.queryService.select("in_order_line").eq("order_id",row.id).orderBy("order_line_no", "ASC").findAll();
         if (isCommit) {
           var orderLineDeleteList = $.queryService.select("in_order_line_delete").eq("order_id",row.id).orderBy("order_line_no", "ASC").findAll();
           if (orderLineDeleteList.length > 0) {
             orderLineList.addAll(orderLineDeleteList);
           }
         }
         content = content + "<table border-collapse='collapse' cellspacing='0' cellpadding='0' border='1px' solid #000000 style='border-collapse:collapse'>"+
         "<tr style='background:#fff;border-bottom:solid 1px #000000'>"+
            "<th style='border:0.5px solid #000000;white-space: nowrap;padding: 2px;font-size: 14px;' bgcolor='#00BFFF'>orderNO</th>"+
            "<th style='border:0.5px solid #000000;white-space: nowrap;padding: 2px;font-size: 14px;' bgcolor='#00BFFF'>Channel</th>"+
            "<th style='border:0.5px solid #000000;white-space: nowrap;padding: 2px;font-size: 14px;' bgcolor='#00BFFF'>Date</th>"+
            // "<th style='border:0.5px solid #000000;white-space: nowrap;padding: 2px;font-size: 14px;' >HQ</th>"+
            "<th style='border:0.5px solid #000000;white-space: nowrap;padding: 2px;font-size: 14px;' bgcolor='#00BFFF'>Agent</th>"+
            "<th style='border:0.5px solid #000000;white-space: nowrap;padding: 2px;font-size: 14px;' bgcolor='#00BFFF'>Owner</th>"+
            "<th style='border:0.5px solid #000000;white-space: nowrap;padding: 2px;font-size: 14px;' bgcolor='#00BFFF'>Stock</th>"+
            "<th style='border:0.5px solid #000000;white-space: nowrap;padding: 2px;font-size: 14px;' bgcolor='#00BFFF'>Inter-Company PO</th>"+
            "<th style='border:0.5px solid #000000;white-space: nowrap;padding: 2px;font-size: 14px;' bgcolor='#00BFFF'>Release Batch</th>"+
            "<th style='border:0.5px solid #000000;white-space: nowrap;padding: 2px;font-size: 14px;' bgcolor='#00BFFF'>Batch</th>"+
            "<th style='border:0.5px solid #000000;white-space: nowrap;padding: 2px;font-size: 14px;' bgcolor='#00BFFF'>Type</th>"+
            "<th style='border:0.5px solid #000000;white-space: nowrap;padding: 2px;font-size: 14px;' bgcolor='#00BFFF'>Power</th>"+
            "<th style='border:0.5px solid #000000;white-space: nowrap;padding: 2px;font-size: 14px;' bgcolor='#00BFFF'>QTY</th>"+
            "<th style='border:0.5px solid #000000;white-space: nowrap;padding: 2px;font-size: 14px;' bgcolor='#00BFFF'>Watts</th>"+
            "<th style='border:0.5px solid #000000;white-space: nowrap;padding: 2px;font-size: 14px;' bgcolor='#00BFFF'>Location</th>"+
            "<th style='border:0.5px solid #000000;white-space: nowrap;padding: 2px;font-size: 14px;' bgcolor='#00BFFF'>Customer</th>"+
            "<th style='border:0.5px solid #000000;white-space: nowrap;padding: 2px;font-size: 14px;' bgcolor='#00BFFF'>Customer PI</th>"+
            "<th style='border:0.5px solid #000000;white-space: nowrap;padding: 2px;font-size: 14px;' bgcolor='#00BFFF'>Terms</th>"+
            "<th style='border:0.5px solid #000000;white-space: nowrap;padding: 2px;font-size: 14px;' bgcolor='#00BFFF'>TSW SO</th>"+
            // "<th style='border:0.5px solid #000000;white-space: nowrap;padding: 2px;font-size: 14px;' >Delivery Line Number</th>"+
            "<th style='border:0.5px solid #000000;white-space: nowrap;padding: 2px;font-size: 14px;' bgcolor='#00BFFF'>TAX code</th>"+
            "<th style='border:0.5px solid #000000;white-space: nowrap;padding: 2px;font-size: 14px;' bgcolor='#00BFFF'>Number of Releases</th>"
            if (acSet == 'TGM') {
              content = content + "<th style='border:0.5px solid #000000;white-space: nowrap;padding: 2px;font-size: 14px;' bgcolor='#00BFFF'>TGM SO</th>"
              content = content + "<th style='border:0.5px solid #000000;white-space: nowrap;padding: 2px;font-size: 14px;' bgcolor='#00BFFF'>TGM PO</th>"
            }else if (acSet == 'TIL') {
              content = content + "<th style='border:0.5px solid #000000;white-space: nowrap;padding: 2px;font-size: 14px;' bgcolor='#00BFFF'>TIL SO</th>"
              content = content + "<th style='border:0.5px solid #000000;white-space: nowrap;padding: 2px;font-size: 14px;' bgcolor='#00BFFF'>TIL PO</th>"
            }else if (acSet == 'TLB') {
              content = content + "<th style='border:0.5px solid #000000;white-space: nowrap;padding: 2px;font-size: 14px;' bgcolor='#00BFFF'>TLB SO</th>"
              content = content + "<th style='border:0.5px solid #000000;white-space: nowrap;padding: 2px;font-size: 14px;' bgcolor='#00BFFF'>TLB PO</th>"
            }else if (acSet == 'TSP') {
              content = content + "<th style='border:0.5px solid #000000;white-space: nowrap;padding: 2px;font-size: 14px;' bgcolor='#00BFFF'>TSP SO</th>"
              content = content + "<th style='border:0.5px solid #000000;white-space: nowrap;padding: 2px;font-size: 14px;' bgcolor='#00BFFF'>TSP PO</th>"
            }else if (acSet == 'TUK') {
              content = content + "<th style='border:0.5px solid #000000;white-space: nowrap;padding: 2px;font-size: 14px;' bgcolor='#00BFFF'>TUK SO</th>"
              content = content + "<th style='border:0.5px solid #000000;white-space: nowrap;padding: 2px;font-size: 14px;' bgcolor='#00BFFF'>TUK PO</th>"
            }
            content = content + "<th style='border:0.5px solid #000000;white-space: nowrap;padding: 2px;font-size: 14px;' bgcolor='#00BFFF'>Comments</th>";
            content = content + "</tr>";
         //循环拼接数据
         orderLineList.forEach(function (lin) {
             var datas = common.isNullOrEmpty(lin.request_release_date) ? '' : common.formatDateTime(lin.request_release_date, "yyyy/MM/dd")
              var interCompanyPo =lin.inter_company_po==null?"":lin.inter_company_po;
              var power=lin.power==null?"":lin.power;
              var lot_no=lin.lot_no==null?"":lin.lot_no;
              var agent_name = row.agent_name==null?"":(row.agent_name.toString().indexOf('HIH')>=0?"HIH":row.agent_name);
              var qty=lin.qty==null?"":lin.qty;
              var watts=lin.watts==null?"":lin.watts;
              var location=lin.location==null?"":lin.location;
              var customerName = row.customer_name==null?"":row.customer_name;
              var customerPiNo =lin.customer_pi_no==null?"":lin.customer_pi_no;
              var soNo = lin.so_no==null?"":lin.so_no;
              var soTax=lin.so_tax==null?"": lin.so_tax;
              var comments=lin.comments==null?"": lin.comments;
              var is_delete_remark=lin.is_delete_remark==null?"": lin.is_delete_remark;
            content = content + "<tr style='background:#fff;border-bottom:solid 1px #000000'>"
            // "<td style='text-align: center; vertical-align: middle;border:0.5px solid #000000;white-space: nowrap;padding: 2px;font-size: 14px;"+ ((lin.is_delete == '1' || isCancel == 'Y') ? "text-decoration: line-through;color:red;" : (lin.is_delete == '2' ? "color:red;" : "")) +"'>"+ lin.order_no +"</td>"+

            if (otmHost.indexOf('otms.trinasolar')<0) {
              content = content + "<td style='text-align: center; vertical-align: middle;border:0.5px solid #000000;white-space: nowrap;padding: 2px;font-size: 14px;"+ ((lin.is_delete == '1' || isCancel == 'Y') ? "text-decoration: line-through;color:red;" : (lin.is_delete == '2' ? "color:red;" : "")) +"'><a href='https://otmuat.trinasolar.com/#/l/in_order_search?orderNo="+ row.order_no +"'>"+ lin.order_no +"</a></td>"
            }else {
              content = content + "<td style='text-align: center; vertical-align: middle;border:0.5px solid #000000;white-space: nowrap;padding: 2px;font-size: 14px;"+ ((lin.is_delete == '1' || isCancel == 'Y') ? "text-decoration: line-through;color:red;" : (lin.is_delete == '2' ? "color:red;" : "")) +"'><a href='https://otms.trinasolar.com/#/l/in_order_search?orderNo="+ row.order_no +"'>"+ lin.order_no +"</a></td>"
            }
            content = content + "<td  style='text-align: center; vertical-align: middle;border:0.5px solid #000000;white-space: nowrap;padding: 2px;font-size: 14px;"+ ((lin.is_delete == '1' || isCancel == 'Y') ? "text-decoration: line-through;color:red;" : (lin.is_delete == '2' ? "color:red;" : "")) +"'>"+ row.channel +"</td>"+
            "<td  style='text-align: center; vertical-align: middle;border:0.5px solid #000000;white-space: nowrap;padding: 2px;font-size: 14px;"+ ((lin.is_delete == '1' || isCancel == 'Y') ? "text-decoration: line-through;color:red;" : (lin.is_delete == '2' ? "color:red;" : "")) +"'>"+ datas +"</td>"+
            // "<td  style='text-align: center; vertical-align: middle;border:0.5px solid #000000;white-space: nowrap;padding: 2px;font-size: 14px;"+ ((lin.is_delete == '1' || isCancel == 'Y') ? "text-decoration: line-through;color:red;" : (lin.is_delete == '2' ? "color:red;" : "")) +"'>"+ "" +"</td>"+
            "<td  style='text-align: center; vertical-align: middle;border:0.5px solid #000000;white-space: nowrap;padding: 2px;font-size: 14px;"+ ((lin.is_delete == '1' || isCancel == 'Y') ? "text-decoration: line-through;color:red;" : (lin.is_delete == '2' ? "color:red;" : "")) +"'>"+ agent_name +"</td>"+
            "<td  style='text-align: center; vertical-align: middle;border:0.5px solid #000000;white-space: nowrap;padding: 2px;font-size: 14px;"+ ((lin.is_delete == '1' || isCancel == 'Y') ? "text-decoration: line-through;color:red;" : (lin.is_delete == '2' ? "color:red;" : "")) +"'>"+ row.owner +"</td>"+
            "<td  style='text-align: center; vertical-align: middle;border:0.5px solid #000000;white-space: nowrap;padding: 2px;font-size: 14px;"+ ((lin.is_delete == '1' || isCancel == 'Y') ? "text-decoration: line-through;color:red;" : (lin.is_delete == '2' ? "color:red;" : "")) +"'>"+ row.wms_stock  +"</td>"+
            "<td  style='text-align: center; vertical-align: middle;border:0.5px solid #000000;white-space: nowrap;padding: 2px;font-size: 14px;"+ ((lin.is_delete == '1' || isCancel == 'Y') ? "text-decoration: line-through;color:red;" : (lin.is_delete == '2' ? "color:red;" : "")) +"'>"+ interCompanyPo +"</td>"+
            "<td  style='text-align: center; vertical-align: middle;border:0.5px solid #000000';white-space: nowrap;padding: 2px;font-size: 14px;"+ ((lin.is_delete == '1' || isCancel == 'Y') ? "text-decoration: line-through;color:red;" : (lin.is_delete == '2' ? "color:red;" : "")) +"'>"+ (common.isNullOrEmpty(lin.releases_batch) ? '' : lin.releases_batch)  +"</td>"+
            "<td style='text-align: center; vertical-align: middle;border:0.5px solid #000000;white-space: nowrap;padding: 2px;font-size: 14px;"+ ((lin.is_delete == '1' || isCancel == 'Y') ? "text-decoration: line-through;color:red;" : (lin.is_delete == '2' ? "color:red;" : "")) +"'>"+ lot_no+"</td>"+
            "<td style='text-align: center; vertical-align: middle;border:0.5px solid #000000;white-space: nowrap;padding: 2px;font-size: 14px;"+ ((lin.is_delete == '1' || isCancel == 'Y') ? "text-decoration: line-through;color:red;" : (lin.is_delete == '2' ? "color:red;" : "")) +"'>"+ lin.product +"</td>"+
            "<td style='text-align: center; vertical-align: middle;border:0.5px solid #000000;white-space: nowrap;padding: 2px;font-size: 14px;"+ ((lin.is_delete == '1' || isCancel == 'Y') ? "text-decoration: line-through;color:red;" : (lin.is_delete == '2' ? "color:red;" : "")) +"'>"+ power +"</td>"+
            "<td style='text-align: center; vertical-align: middle;border:0.5px solid #000000;white-space: nowrap;padding: 2px;font-size: 14px;"+ ((lin.is_delete == '1' || isCancel == 'Y') ? "text-decoration: line-through;color:red;" : (lin.is_delete == '2' ? "color:red;" : "")) +"'>"+ qty +"</td>"+
            "<td style='text-align: center; vertical-align: middle;border:0.5px solid #000000;white-space: nowrap;padding: 2px;font-size: 14px;"+ ((lin.is_delete == '1' || isCancel == 'Y') ? "text-decoration: line-through;color:red;" : (lin.is_delete == '2' ? "color:red;" : "")) +"'>"+ watts +"</td>"+
            "<td style='text-align: center; vertical-align: middle;border:0.5px solid #000000;white-space: nowrap;padding: 2px;font-size: 14px;"+ ((lin.is_delete == '1' || isCancel == 'Y') ? "text-decoration: line-through;color:red;" : (lin.is_delete == '2' ? "color:red;" : "")) +"'>"+ location +"</td>"+
            "<td  style='text-align: center; vertical-align: middle;border:0.5px solid #000000;white-space: nowrap;padding: 2px;font-size: 14px;"+ ((lin.is_delete == '1' || isCancel == 'Y') ? "text-decoration: line-through;color:red;" : (lin.is_delete == '2' ? "color:red;" : "")) +"'>"+ customerName+"</td>"+
            "<td  style='text-align: center; vertical-align: middle;border:0.5px solid #000000;white-space: nowrap;padding: 2px;font-size: 14px;"+ ((lin.is_delete == '1' || isCancel == 'Y') ? "text-decoration: line-through;color:red;" : (lin.is_delete == '2' ? "color:red;" : "")) +"'>"+ customerPiNo +"</td>"+
            "<td  style='text-align: center; vertical-align: middle;border:0.5px solid #000000;white-space: nowrap;padding: 2px;font-size: 14px;"+ ((lin.is_delete == '1' || isCancel == 'Y') ? "text-decoration: line-through;color:red;" : (lin.is_delete == '2' ? "color:red;" : "")) +"'>"+ row.inco_term +"</td>"+
            "<td  style='text-align: center; vertical-align: middle;border:0.5px solid #000000;white-space: nowrap;padding: 2px;font-size: 14px;"+ ((lin.is_delete == '1' || isCancel == 'Y') ? "text-decoration: line-through;color:red;" : (lin.is_delete == '2' ? "color:red;" : "")) +"'>"+ soNo +"</td>"+
            // "<td  style='text-align: center; vertical-align: middle;border:0.5px solid #000000;white-space: nowrap;padding: 2px;font-size: 14px;"+ ((lin.is_delete == '1' || isCancel == 'Y') ? "text-decoration: line-through;color:red;" : (lin.is_delete == '2' ? "color:red;" : "")) +"'>"+ "" +"</td>"+
            "<td  style='text-align: center; vertical-align: middle;border:0.5px solid #000000;white-space: nowrap;padding: 2px;font-size: 14px;"+ ((lin.is_delete == '1' || isCancel == 'Y') ? "text-decoration: line-through;color:red;" : (lin.is_delete == '2' ? "color:red;" : "")) +"'>"+ soTax +"</td>"+
            "<td  style='text-align: center; vertical-align: middle;border:0.5px solid #000000;white-space: nowrap;padding: 2px;font-size: 14px;"+ ((lin.is_delete == '1' || isCancel == 'Y') ? "text-decoration: line-through;color:red;" : (lin.is_delete == '2' ? "color:red;" : "")) +"'>"+ (row.release_count == 0 ? 'OK' : row.release_count)+"</td>"
            if (acSet == 'TGM' || acSet == 'TIL' || acSet == 'TLB' || acSet == 'TSP' || acSet == 'TUK') {
              content = content + "<td  style='text-align: center; vertical-align: middle;border:0.5px solid #000000;white-space: nowrap;padding: 2px;font-size: 14px;"+ ((lin.is_delete == '1' || isCancel == 'Y') ? "text-decoration: line-through;color:red;" : (lin.is_delete == '2' ? "color:red;" : "")) +"'>"+ (common.isNullOrEmpty(lin.terminal_so) ? '' : lin.terminal_so) +"</td>"
              content = content + "<td  style='text-align: center; vertical-align: middle;border:0.5px solid #000000;white-space: nowrap;padding: 2px;font-size: 14px;"+ ((lin.is_delete == '1' || isCancel == 'Y') ? "text-decoration: line-through;color:red;" : (lin.is_delete == '2' ? "color:red;" : "")) +"'>"+ (common.isNullOrEmpty(lin.terminal_po) ? '' : lin.terminal_po) +"</td>"
            }
            content = content + "<td  style='text-align: center; vertical-align: middle;border:0.5px solid #000000';white-space: nowrap;padding: 2px;font-size: 14px;"+ ((lin.is_delete == '1' || isCancel == 'Y') ? "text-decoration: line-through;color:red;" : (lin.is_delete == '2' ? "color:red;" : "")) +"'>"+ (common.isNullOrEmpty(is_delete_remark) ? comments : is_delete_remark)  +"</td>"
            content = content + "</tr>";

         });
         content = content + "</table>"
         content = content + "</body></html>"
         //附件内容TODO
         //查询附件明细
         var docs = common.arrayList();
         if (!common.isNullOrEmpty(appointEmailFiles) && appointEmailFiles.length > 0) {
           docs = appointEmailFiles;
         }else {
           var orderAttList = $.queryService.select("in_order_attachment").eq("order_id",row.id).findAll();
           if (orderAttList.length > 0) {
             for (var i = 0; i < orderAttList.length; i++) {
               var aux = orderAttList[i]
               logger.info("aux.attachment===="+aux.attachment)
               var pairs = aux.attachment.split('|'); // 按照'|'拆分
               logger.info("pairs===="+pairs)
               pairs.forEach(function(img) {
                 var image = img.split('='); // 按照'='拆分
                 docs.add(image[1]);//logwire文件code集合
               });
             }
           }
         }

          //1、固定1: 欧洲物流组全体
          //2、固定2: Wang_YanJiao TS/SA(王艳姣) <yanjiao.wang@trinasolar.com>; Huang_YaLu TS(黄雅璐) yalu.huang@trinasolar.com;
          logger.info("workMap====" + workMap)
          if(!common.isNullOrEmpty(workMap.get("LOGISTICS_TEAM"))) {
            //查询工作组邮箱-欧洲物流组
            if (row.lane_type == 'direct') {
              emailList.addAll(workMap.get("LOGISTICS_TEAM"));
            }else {
              emailCopyList.addAll(workMap.get("LOGISTICS_TEAM"));
            }
          }
          if(!common.isNullOrEmpty(workMap.get("CHN_RELEASE_TEAM"))) {
               //查询工作组邮箱-总部放货组
                emailCopyList.addAll(workMap.get("CHN_RELEASE_TEAM"));
          }
          //3、所有业务取TSW Owner的值对应用户邮箱；其他情况不用取；
          if(!common.isNullOrEmpty(ownerEmail)) {
            emailList.add(ownerEmail);
          }
          //如果是直营的，需要加上：全体欧洲直销运营组
          if(row.channel=="UTILITY" && !common.isNullOrEmpty(workMap.get("UTILITY_TEAM"))) {
             emailCopyList.addAll(workMap.get("UTILITY_TEAM"));
          }
          //如果是直营的，需要加上：国内直销运营组
          if(row.channel=="UTILITY" && !common.isNullOrEmpty(workMap.get("UTILITY_CHN_RELEASE_TEAM"))) {
             emailCopyList.addAll(workMap.get("UTILITY_CHN_RELEASE_TEAM"));
          }
          //如果是分销的，需要加上：国内分销运营组
          if(row.channel=="DISTRIBUTION" && !common.isNullOrEmpty(workMap.get("DISTRIBUTION_CHN_RELEASE_TEAM"))) {
             emailCopyList.addAll(workMap.get("DISTRIBUTION_CHN_RELEASE_TEAM"));
          }
          //4、信控财务: 截取订单表头PI值,第一个“”-“”前面的内容
          var result="";
          if(!common.isNullOrEmpty(row.customer_pi_real)) {
             result = row.customer_pi_real.split('-')[0];
          }
          if (!common.isNullOrEmpty(workMap.get(result))) {
            emailCopyList.addAll(workMap.get(result));
          }
          // if(result=="TSW" && !common.isNullOrEmpty((workMap.get("TSW"))){
          //    emailCopyList.addAll(workMap.get("TSW"));
          // }else if(result=="TSP" && !common.isNullOrEmpty((workMap.get("TSP"))){
          //    emailCopyList.addAll(workMap.get("TSP"));
          // }else if(result=="TLB" && !common.isNullOrEmpty((workMap.get("TLB"))){
          //    emailCopyList.addAll(workMap.get("TLB"));
          // }else if(result=="TIL" && !common.isNullOrEmpty((workMap.get("TIL"))){
          //    emailCopyList.addAll(workMap.get("TIL"));
          // }

          logger.info("appointEmailList====" + appointEmailList)
          if (common.isNullOrEmpty(appointEmailList)) {
            logger.info("==========111===========")
            //承运商邮箱
            if (row.lane_type == 'Inbound' && row.agent_name == 'EASYSENT') {
              emailList.add("inbound@sunbirdlogistics.com");
            }else if (row.lane_type == 'Outbound' && row.agent_name == 'EASYSENT') {
              emailList.add("ops@sunbirdlogistics.com");
            }else {
              if (!common.isNullOrEmpty(row.agent_id)) {
                var agent_users = $.queryService.select("user").eq("carrier", row.agent_id).findAll(); // 查询数据
                logger.info("=======agent_users.length=====" + agent_users.length)
                agent_users.forEach(function (agent_user) {
                  if (agent_user.email) {
                    emailList.add(agent_user.email);// 添加收件人邮箱
                  }
                });
              }
            }
          }

          logger.info("emailList====" + emailList)
          logger.info("emailCopyList====" + emailCopyList)
          if (!common.isNullOrEmpty(appointEmailList) && appointEmailList.length > 0 && appointEmailList != 'Y') {
            emailList = appointEmailList;
            emailCopyList.clear()
          }
          //如果没有联系发送失败
          if(emailList.size()==0){
              return '0';
          }

          if (otmHost.indexOf('otms.trinasolar')<0) {
            emailList.clear()
            emailList.add("ian.gao@logwirecloud.com");//gaoyang测试账号
            emailCopyList.clear()
            emailCopyList.add("zhijian.wang@trinasolar.com");//gaoyang测试账号
          }
      logger.info("emailList=========="+emailList.size());
      //每个订单发送一次
      messageEmailService.send(title, content, emailList, emailCopyList, docs, "trina_solar_account");//标题、内容、收件人、附件、消息配置代码
        if (isCancel == 'Y') {
          emailFlag="0"
        }else {
          emailFlag="1"
        }
      }catch(e){
        if (isCancel == 'Y') {
          emailFlag="1"
        }else {
          emailFlag="0"
        }
        returnFlag = 'F';
        errorMessag = e;
        logger.info("邮件发送失败===:"+e.toString());
      }
      returnMap.put("emailFlag", emailFlag);
      returnMap.put("returnFlag", returnFlag);
      returnMap.put("errorMessag", errorMessag);
    return  returnMap;
}


actions.eu_order_send_email_ac = function ($, namespace, request, response) {
   var actionData = request.body;
   var rows = actionData.selectedRows;
     //=======查询用户信息、邮箱=======
     var userMap = common.hashMap();
     var usetList = $.queryService.select("user").findAll()
     usetList.forEach(function(usr){
        userMap.put(usr.common_name,usr.email);
     })
     //====查询所有邮箱组信息=======
     var workMap= common.hashMap();
     var emailGroup = $.queryService.select("eu_email_group").findAll();
     emailGroup.forEach(function(gp){
       var list = common.arrayList();
       if (workMap[gp.work_group]) {
         list = workMap[gp.work_group];
       }
       if (!common.isNullOrEmpty(gp.email)) {
         var gpEmailList = gp.email.toString().split(',')
         list.addAll(gpEmailList);
       }
        workMap.put(gp.work_group,list);
     })
    //===循环处理托盘信息====
    var successNoList = common.arrayList();
    var failNoList = common.arrayList();
    rows.forEach(function(row){
      var returnMap = common.hashMap();
      var emailFlag = '0';
      var emailD = userMap.get(row.owner);//获取邮箱
      if(common.isNullOrEmpty(emailD) && row.lane_type != 'Inbound'){
        throw "Owner["+ row.owner +"]对应邮箱不存在!";
      }
      if(row.lane_type=="Outbound" && row.business_type=="Sales"){
         //当订单对应TSW Owner的值对应用户邮箱不为空,则提示"Owner对应邮箱不存在,发放失败!"
         returnMap =  common.eu_order_send_email($, row, emailD, workMap, null, null, null, null, null, null);//调用发送邮件公共方法
         emailFlag = returnMap.emailFlag
      }else if(row.lane_type=="direct" && row.business_type=="Sales"){
         //港口直发的分销的订单（运输段为港口直发，业务类型为销售）
         //渠道为分销、直销--hss 20250401
         if( row.channel=="DISTRIBUTION" || row.channel=="UTILITY"){
            returnMap = common.eu_order_send_email($, row, emailD, workMap, null, null, null, null, null, null);
            emailFlag = returnMap.emailFlag
         }
      }
      $.queryService.createUpdate("in_order").set("email_flag", emailFlag).eq("id", row.id).update();

      if (returnMap.returnFlag == 'S') {
        successNoList.add(row.order_no)
      }else {
        failNoList.add(row.order_no)
      }
    })
   //返回信息
   response.code = "none";
   if (successNoList.length > 0 && failNoList.length <= 0) {
     response.message =$.getProject().getMessageSourceAccessor().getMessage("response.success");
   }else if (successNoList.length > 0 && failNoList.length > 0) {
     response.message = '操作成功，其中订单'+ failNoList +'发送邮件失败';
   }else {
     response.message = '订单'+ failNoList +'发送邮件失败';
   }
}


actions.eu_order_send_cancel_email_ac = function ($, namespace, request, response) {
   var actionData = request.body;
   var rows = actionData.selectedRows;
     //=======查询用户信息、邮箱=======
     var userMap = common.hashMap();
     var usetList = $.queryService.select("user").findAll()
     usetList.forEach(function(usr){
        userMap.put(usr.common_name,usr.email);
     })
     //====查询所有邮箱组信息=======
     var workMap= common.hashMap();
     var emailGroup = $.queryService.select("eu_email_group").findAll();
     emailGroup.forEach(function(gp){
       var list = common.arrayList();
       if (workMap[gp.work_group]) {
         list = workMap[gp.work_group];
       }
       if (!common.isNullOrEmpty(gp.email)) {
         var gpEmailList = gp.email.toString().split(',')
         list.addAll(gpEmailList);
       }
        workMap.put(gp.work_group,list);
     })
   var successNoList = common.arrayList();
   var failNoList = common.arrayList();
    rows.forEach(function(row){
      var returnMap = common.hashMap();
      var emailFlag = '1';
      var emailD = userMap.get(row.owner);//获取邮箱
      if(common.isNullOrEmpty(emailD) && row.lane_type != 'Inbound'){
        throw "Owner["+ row.owner +"]对应邮箱不存在!";
      }
      if(row.lane_type=="Outbound" && row.business_type=="Sales"){
         //当订单对应TSW Owner的值对应用户邮箱不为空,则提示"Owner对应邮箱不存在,发放失败!"
         returnMap =  common.eu_order_send_email($, row, emailD, workMap, 'Y', null, null, null, null, null);//调用发送邮件公共方法
         emailFlag = returnMap.emailFlag

      }else if(row.lane_type=="direct" && row.business_type=="Sales"){
         //港口直发的分销的订单（运输段为港口直发，业务类型为销售）
         //渠道为分销、直销--hss 20250401
         if( row.channel=="DISTRIBUTION" || row.channel=="UTILITY"){
            returnMap = common.eu_order_send_email($, row, emailD, workMap, 'Y', null, null, null, null, null);
            emailFlag = returnMap.emailFlag
         }
      }
      $.queryService.createUpdate("in_order").set("email_flag", emailFlag).eq("id", row.id).update();

      if (returnMap.returnFlag == 'S') {
        successNoList.add(row.order_no)
      }else {
        failNoList.add(row.order_no)
      }
    })
   //返回信息
   response.code = "none";
   if (successNoList.length > 0 && failNoList.length <= 0) {
     response.message =$.getProject().getMessageSourceAccessor().getMessage("response.success");
   }else if (successNoList.length > 0 && failNoList.length > 0) {
     response.message = '操作成功，其中订单'+ failNoList +'发送邮件失败';
   }else {
     response.message = '订单'+ failNoList +'发送邮件失败';
   }
}


actions.notifiedLogistics = function ($, namespace, request, response) {
  var actionData = request.body;
  var rows = actionData.selectedRows;

  //=======查询用户信息、邮箱=======
  var userMap = common.hashMap();
  var usetList = $.queryService.select("user").findAll()
  usetList.forEach(function(usr){
     userMap.put(usr.common_name,usr.email);
  })
  //====查询所有邮箱组信息=======
  var workMap= common.hashMap();
  var emailGroup = $.queryService.select("eu_email_group").findAll();
  emailGroup.forEach(function(gp){
    var list = common.arrayList();
    if (workMap[gp.work_group]) {
      list = workMap[gp.work_group];
    }
    if (!common.isNullOrEmpty(gp.email)) {
      var gpEmailList = gp.email.toString().split(',')
      list.addAll(gpEmailList);
    }
     workMap.put(gp.work_group,list);
  })

  rows.forEach(function(row){
    var emailD = userMap.get(row.owner);//获取邮箱
    if(common.isNullOrEmpty(emailD)){
      throw "Owner["+ row.owner +"]对应邮箱不存在!";
    }
  })

  var successNoList = common.arrayList();
  var failNoList = common.arrayList();
  rows.forEach(function(row){
    var returnMap = common.hashMap();
    var notice_log_status = '0';
    var emailD = userMap.get(row.owner);//获取邮箱
    returnMap = common.eu_order_send_email($, row, emailD, workMap, null, 'Y', null, null, null, null);
    notice_log_status = returnMap.emailFlag
    if (notice_log_status == '1') {
      $.queryService.createUpdate("in_order").set("status", "NoticedLog").set("notice_log_status", notice_log_status).eq("id", row.id).update();
    }else {
      $.queryService.createUpdate("in_order").set("notice_log_status", notice_log_status).eq("id", row.id).update();
    }

    if (returnMap.returnFlag == 'S') {
      successNoList.add(row.order_no)
    }else {
      failNoList.add(row.order_no)
    }
  })
  //返回信息
  response.code = "none";
  if (successNoList.length > 0 && failNoList.length <= 0) {
    response.message =$.getProject().getMessageSourceAccessor().getMessage("response.success");
  }else if (successNoList.length > 0 && failNoList.length > 0) {
    response.message = '操作成功，其中订单'+ failNoList +'发送邮件失败';
  }else {
    response.message = '订单'+ failNoList +'发送邮件失败';
  }
}


actions.notifiedLogisticsCancel = function ($, namespace, request, response) {
  var actionData = request.body;
  var rows = actionData.selectedRows;

  //=======查询用户信息、邮箱=======
  var userMap = common.hashMap();
  var usetList = $.queryService.select("user").findAll()
  usetList.forEach(function(usr){
     userMap.put(usr.common_name,usr.email);
  })
  //====查询所有邮箱组信息=======
  var workMap= common.hashMap();
  var emailGroup = $.queryService.select("eu_email_group").findAll();
  emailGroup.forEach(function(gp){
    var list = common.arrayList();
    if (workMap[gp.work_group]) {
      list = workMap[gp.work_group];
    }
    if (!common.isNullOrEmpty(gp.email)) {
      var gpEmailList = gp.email.toString().split(',')
      list.addAll(gpEmailList);
    }
     workMap.put(gp.work_group,list);
  })

  rows.forEach(function(row){
    var emailD = userMap.get(row.owner);//获取邮箱
    if(common.isNullOrEmpty(emailD)){
      throw "Owner["+ row.owner +"]对应邮箱不存在!";
    }
  })

  var successNoList = common.arrayList();
  var failNoList = common.arrayList();
  rows.forEach(function(row){
    var returnMap = common.hashMap();
    var notice_log_status = '1';
    var emailD = userMap.get(row.owner);//获取邮箱
    returnMap = common.eu_order_send_email($, row, emailD, workMap, 'Y', 'Y', null, null, null, null);
    notice_log_status = returnMap.emailFlag
    if (notice_log_status == '0') {
      $.queryService.createUpdate("in_order").set("status", "CancelNoticedLog").set("notice_log_status", notice_log_status).eq("id", row.id).update();
    }else {
      $.queryService.createUpdate("in_order").set("notice_log_status", notice_log_status).eq("id", row.id).update();
    }

    if (returnMap.returnFlag == 'S') {
      successNoList.add(row.order_no)
    }else {
      failNoList.add(row.order_no)
    }
  })
  //返回信息
  response.code = "none";
  if (successNoList.length > 0 && failNoList.length <= 0) {
    response.message =$.getProject().getMessageSourceAccessor().getMessage("response.success");
  }else if (successNoList.length > 0 && failNoList.length > 0) {
    response.message = '操作成功，其中订单'+ failNoList +'发送邮件失败';
  }else {
    response.message = '订单'+ failNoList +'发送邮件失败';
  }
}
