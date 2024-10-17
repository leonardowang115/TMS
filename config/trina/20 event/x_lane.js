//insert save前获取i_transaction_no
eventHandlers.x_lane_service_timeQueryInsertBefore = function ($, event) {
  var header = event.data.data.header;

  header.dest_geo_hierarchy_gid = header.source_geo_hierarchy_gid
  header.source_zone1 = '时效基础数据'

  if (header.source_geo_hierarchy_gid == 'CITY'){
    if (_isNullOrEmpty(header.source_city)){
      throw ($.getProject().getMessageSourceAccessor().getMessage("response.source_city_verify"))
    }
    if (_isNullOrEmpty(header.dest_city)){
      throw ($.getProject().getMessageSourceAccessor().getMessage("response.dest_city_verify"))
    }

    header.source_location_gid = ''
    header.dest_location_gid = ''
    header.source_country_code3_gid = 'CN'
    header.dest_country_code3_gid = 'CN'

  } else if (header.source_geo_hierarchy_gid == 'LOCATION'){
    if (_isNullOrEmpty(header.source_location_gid)){
      throw ($.getProject().getMessageSourceAccessor().getMessage("response.source_location_verify"))
    }
    if (_isNullOrEmpty(header.dest_location_gid)){
      throw ($.getProject().getMessageSourceAccessor().getMessage("response.dest_location_verify"))
    }
    header.source_city = ''
    header.dest_city = ''
  }else {
      throw ($.getProject().getMessageSourceAccessor().getMessage("response.geo_hierarchy_verify"))
  }

  if (!/^[0-9]+$/.exec(header.source_zone2)) {
    throw ($.getProject().getMessageSourceAccessor().getMessage("response.service_time_integer_verify"))
  }

  if (_isNullOrEmpty(header.x_lane_xid))  {
    var nextvalSql = "select X_LANE_SEQUENCE.NEXTVAL nextval from dual"
    var nextvalList = $.getQueryService().getJdbcTemplate().queryForList(nextvalSql)
    var nextval = nextvalList.get(0).get("nextval")
    header.x_lane_xid = nextval
    header.x_lane_gid = 'TRINA.'+nextval
  }


  if   (header.source_zone4 == '1'){    //如果当前记录生效

    if (_isNullOrEmpty(header.source_zone3)){                     //如果船公司为空
      if  (header.source_geo_hierarchy_gid == 'CITY') {          //如果城市到城市

        var duplicated = $.queryService.select("x_lane_service_timeQuery")
        .eq('source_geo_hierarchy_gid',header.source_geo_hierarchy_gid)
        .eq('dest_geo_hierarchy_gid',header.dest_geo_hierarchy_gid)
        .eq('source_city',header.source_city)
        .eq('dest_city',header.dest_city)
        // .eq('source_location_gid',header.source_location_gid)
        // .eq('dest_location_gid',header.dest_location_gid)
        // .eq('source_zone3',header.source_zone3)
        .ne('x_lane_gid',header.x_lane_gid)
        // .ne('source_zone4','1')
        .findAll()

        duplicated.forEach(function(r){
          if (_isNullOrEmpty(r.source_zone3)) {
              throw ($.getProject().getMessageSourceAccessor().getMessage("response.service_time_duplicated"))  + ' [' + r.x_lane_gid + ' ]'       //如果匹配到的记录船公司也为空，则报错
          }
              })

      } else if (header.source_geo_hierarchy_gid == 'LOCATION') {   //如果location点到点

        var duplicated = $.queryService.select("x_lane_service_timeQuery")
        .eq('source_geo_hierarchy_gid',header.source_geo_hierarchy_gid)
        .eq('dest_geo_hierarchy_gid',header.dest_geo_hierarchy_gid)
        // .eq('source_city',header.source_city)
        // .eq('dest_city',header.dest_city)
        .eq('source_location_gid',header.source_location_gid)
        .eq('dest_location_gid',header.dest_location_gid)
        // .eq('source_zone3',header.source_zone3)
        .ne('x_lane_gid',header.x_lane_gid)
        .ne('source_zone4','1')
        .findAll()

        duplicated.forEach(function(r){
          if (_isNullOrEmpty(r.source_zone3)) {
              throw ($.getProject().getMessageSourceAccessor().getMessage("response.service_time_duplicated"))  + ' [' + r.x_lane_gid + ' ]'       //如果匹配到的记录船公司也为空，则报错
          }
        })
      }
    }


    if (!(_isNullOrEmpty(header.source_zone3))) {      //如果船公司不为空
      if  (header.source_geo_hierarchy_gid == 'CITY') {

        var duplicated = $.queryService.select("x_lane_service_timeQuery")
        .eq('source_geo_hierarchy_gid',header.source_geo_hierarchy_gid)
        .eq('dest_geo_hierarchy_gid',header.dest_geo_hierarchy_gid)
        .eq('source_city',header.source_city)
        .eq('dest_city',header.dest_city)
        // .eq('source_location_gid',header.source_location_gid)
        // .eq('dest_location_gid',header.dest_location_gid)
        .eq('source_zone3',header.source_zone3)
        .ne('x_lane_gid',header.x_lane_gid)
        .ne('source_zone4','1')
        .findAll()

        duplicated.forEach(function(r){
                throw ($.getProject().getMessageSourceAccessor().getMessage("response.service_time_duplicated"))  + ' [' + r.x_lane_gid + ' ]'       //如果匹配到的记录船公司也为空，则报错
              })
      } else if    (header.source_geo_hierarchy_gid == 'LOCATION') {

        var duplicated = $.queryService.select("x_lane_service_timeQuery")
        .eq('source_geo_hierarchy_gid',header.source_geo_hierarchy_gid)
        .eq('dest_geo_hierarchy_gid',header.dest_geo_hierarchy_gid)
        // .eq('source_city',header.source_city)
        // .eq('dest_city',header.dest_city)
        .eq('source_location_gid',header.source_location_gid)
        .eq('dest_location_gid',header.dest_location_gid)
        .eq('source_zone3',header.source_zone3)
        .ne('x_lane_gid',header.x_lane_gid)
        .ne('source_zone4','1')
        .findAll()

        duplicated.forEach(function(r){
                throw ($.getProject().getMessageSourceAccessor().getMessage("response.service_time_duplicated"))  + ' [' + r.x_lane_gid + ' ]'       //如果匹配到的记录船公司也为空，则报错
              })

      }
    }

  }





}
